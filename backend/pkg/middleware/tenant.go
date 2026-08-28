package middleware

import (
	"fmt"
	"net/http"
	"strings"
	"zoomda/pkg/database"
	"zoomda/pkg/logger"
	shared "zoomda/pkg/shared/models"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// tenantDisabledMessage — единый текст для приостановленного и заблокированного тенанта:
// внутренняя градация статусов панели клиенту не раскрывается.
const tenantDisabledMessage = "Доступ к системе приостановлен. Обратитесь в поддержку Zoomda."

// TenantMiddleware handles tenant extraction from the subdomain
func TenantMiddleware(sharedDb *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		subdomain := getSubdomain(c.Request.Host)
		if subdomain == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Subdomain is required"})
			c.Abort() // Stop the request
			return
		}

		// Set tenant in context for logging
		c.Set("tenant", subdomain)

		// Приостановленный и заблокированный в панели тенант не обслуживается вовсе: запрос
		// отбивается до открытия пула, БД клиента при этом сохраняется.
		status, err := database.TenantStatus(subdomain, sharedDb)
		if err != nil {
			// Fail-open: недоступная shared-БД не должна разом отключать всех тенантов.
			// Отсутствие тенанта в zoomda_clients всплывёт ниже, при открытии пула.
			logger.ErrorTenant(subdomain, "не удалось прочитать статус тенанта", err)
		} else if status == shared.TenantStatusSuspended || status == shared.TenantStatusBlocked {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error":   tenantDisabledMessage,
				"message": tenantDisabledMessage,
			})
			return
		}

		// Fetch the tenant database connection from shared DB or cache.
		// Existing-вариант не проверяет наличие БД тенанта отдельным подключением к базе
		// postgres: в рантайме БД уже создана онбордингом, а лишнее соединение на каждое
		// открытие пула било по max_connections.
		tenantDb, err := database.GetTenantDBExisting(subdomain, sharedDb)
		if err != nil {
			c.JSON(500, gin.H{"error": fmt.Sprintf("Error getting tenant DB: %v", err)})
			c.Abort()
			return
		}

		c.Set("tenantDb", tenantDb)
		c.Next()
	}
}

// SubdomainMiddleware handles tenant extraction from the subdomain
func SubdomainMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		subdomain := getSubdomain(c.Request.Host)
		if subdomain == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Subdomain is required"})
			c.Abort() // Stop the request
			return
		}

		c.Set("tenant", subdomain)
		c.Next()
	}
}

// TenantLoggingMiddleware just adds tenant info to context for logging (without DB connection)
func TenantLoggingMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		subdomain := getSubdomain(c.Request.Host)
		if subdomain != "" {
			c.Set("tenant", subdomain)
		}
		c.Next()
	}
}

// Helper function to extract subdomain
func getSubdomain(host string) string {
	parts := strings.Split(host, ".")
	if len(parts) > 2 {
		return parts[0]
	}
	return ""
}
