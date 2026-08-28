package middleware

import (
	"fmt"
	"net/http"
	"runtime"

	"zoomda/pkg/logger"

	"github.com/gin-gonic/gin"
	"github.com/rs/cors"
)

func GinCorsMiddleware() Options {
	o := cors.Options{
		AllowedMethods: []string{
			http.MethodPost,
			http.MethodGet,
			http.MethodPut,
			http.MethodDelete,
			http.MethodOptions,
			http.MethodPatch,
		},
		AllowedOrigins:   []string{"*"},
		AllowCredentials: false,
		AllowedHeaders: []string{
			"Content-Type",
			"Authorization",
			"Content-Length",
			"image/png",
			"accept",
			"application/json",
			"Accept-Encoding",
			"origin",
			"Cache-Control",
			"X-Requested-With",
			"X-CSRF-Token",
			"Idempotency-Key",
		},
		OptionsPassthrough: false,
		ExposedHeaders: []string{
			"Content-Type",
			"Authorization",
			"Idempotency-Replay",
			// "application/json",
			// "multipart/form-data",
			// "application/pdf",
			// "video/mp4",
			// "image/png",
			// "image/jpg",
		},
		Debug:                false,
		OptionsSuccessStatus: 200,
	}

	return o
}

func DebugMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()
	}
}

func RecoveryWithStackTrace() gin.HandlerFunc {
	return func(c *gin.Context) {
		defer func() {
			if r := recover(); r != nil {
				buf := make([]byte, 4096)
				n := runtime.Stack(buf, false)
				stackTrace := string(buf[:n])

				logger.Error(fmt.Sprintf("Panic recovered in middleware:\nPath: %s\nPanic: %v\nStack trace:\n%s",
					c.Request.URL.Path, r, stackTrace))

				c.AbortWithStatus(500)
			}
		}()
		c.Next()
	}
}
