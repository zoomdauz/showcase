// Package sse реализует внутрипроцессный хаб Server-Sent Events для доставки
// операторам CRM real-time уведомлений о новых заказах. Рассылка группируется
// по тенантам (ключ = субдомен). Backend работает в одном инстансе, поэтому
// общей шины (Redis) не требуется.
package sse

import (
	"encoding/json"
	"sync"
	"time"

	"zoomda/pkg/utils"
)

// clientBuffer — размер буфера канала клиента. Если оператор не успевает
// вычитывать события (медленная сеть), лишние отбрасываются, а не копятся.
const clientBuffer = 16

// Client — одно активное SSE-подключение оператора.
type Client struct {
	send chan []byte
}

// Events — канал готовых SSE-payload'ов для чтения хендлером.
func (c *Client) Events() <-chan []byte { return c.send }

// Hub хранит активные подключения, сгруппированные по тенанту.
type Hub struct {
	mu      sync.RWMutex
	clients map[string]map[*Client]struct{}
}

// New создаёт пустой хаб.
func New() *Hub {
	return &Hub{clients: make(map[string]map[*Client]struct{})}
}

// Default — глобальный хаб процесса.
var Default = New()

// Register добавляет нового клиента тенанта и возвращает его.
func (h *Hub) Register(tenant string) *Client {
	c := &Client{send: make(chan []byte, clientBuffer)}
	h.mu.Lock()
	if h.clients[tenant] == nil {
		h.clients[tenant] = make(map[*Client]struct{})
	}
	h.clients[tenant][c] = struct{}{}
	h.mu.Unlock()
	return c
}

// Unregister удаляет клиента и закрывает его канал. Вызывается владельцем
// подключения (хендлером) ровно один раз при завершении стрима.
func (h *Hub) Unregister(tenant string, c *Client) {
	h.mu.Lock()
	if set := h.clients[tenant]; set != nil {
		if _, ok := set[c]; ok {
			delete(set, c)
			close(c.send)
		}
		if len(set) == 0 {
			delete(h.clients, tenant)
		}
	}
	h.mu.Unlock()
}

// Broadcast неблокирующе рассылает payload всем клиентам тенанта. Если буфер
// клиента переполнен — событие для него отбрасывается, чтобы не подвесить
// вызывающий код (оформление заказа). Отправка и close(c.send) сериализованы
// через RWMutex, поэтому запись в закрытый канал невозможна.
func (h *Hub) Broadcast(tenant string, payload []byte) {
	h.mu.RLock()
	for c := range h.clients[tenant] {
		select {
		case c.send <- payload:
		default:
		}
	}
	h.mu.RUnlock()
}

// message — формат SSE-сообщения, совместимый с клиентом CRM
// (crm/src/app/types/websocket.types.ts).
type message struct {
	Type      string      `json:"type"`
	Data      interface{} `json:"data,omitempty"`
	Message   string      `json:"message,omitempty"`
	Timestamp string      `json:"timestamp,omitempty"`
}

func encode(m message) []byte {
	b, _ := json.Marshal(m)
	return b
}

func now() string {
	return utils.GetNowInTimeZone("Asia/Tashkent").Format(time.RFC3339)
}

// WelcomePayload — приветственное событие, отправляемое сразу после подключения.
func WelcomePayload() []byte {
	return encode(message{Type: "welcome", Message: "connected", Timestamp: now()})
}

// NotifyNewOrder рассылает всем операторам тенанта событие о новом заказе.
// Fire-and-forget: не блокирует вызывающий код и не паникует.
func NotifyNewOrder(tenant string, orderID uint64) {
	defer func() { _ = recover() }()
	if tenant == "" {
		return
	}
	payload := encode(message{
		Type:      "order_created",
		Data:      map[string]uint64{"order_id": orderID},
		Timestamp: now(),
	})
	Default.Broadcast(tenant, payload)
}
