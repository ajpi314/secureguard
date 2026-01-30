#!/bin/bash
# Script de Verificación: ¿HR usa Reports?
# Ejecutar en el VPS de producción

echo "🔍 SecureGuard - Verificación de Uso de Reports por HR"
echo "=================================================="
echo ""

# Configuración
BACKEND_PATH="/root/secureguard/backend"
LOG_LINES=2000

echo "📊 Buscando accesos de hr@secureguard.local a /api/reports..."
echo ""

# Método 1: PM2 Logs
echo "🔎 Método 1: Buscando en PM2 logs..."
pm2 logs secureguard-backend --lines $LOG_LINES --nostream 2>/dev/null | \
    grep -i "hr@secureguard.local" | \
    grep -i "reports" | \
    tail -20

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Encontrado! HR SÍ accede a reports"
    echo ""
else
    echo "❌ No encontrado en PM2 logs"
    echo ""
fi

# Método 2: Archivos de log si existen
echo "🔎 Método 2: Buscando en archivos de log..."
cd $BACKEND_PATH 2>/dev/null

if [ -d "logs" ]; then
    find logs -name "*.log" -type f -mtime -7 2>/dev/null | \
    xargs grep -i "hr@secureguard.local" 2>/dev/null | \
    grep -i "reports" | \
    tail -20
    
    if [ $? -eq 0 ]; then
        echo ""
        echo "✅ Encontrado! HR SÍ accede a reports"
        echo ""
    else
        echo "❌ No encontrado en archivos de log"
        echo ""
    fi
else
    echo "ℹ️  Directorio de logs no encontrado"
    echo ""
fi

# Método 3: Journalctl (systemd)
echo "🔎 Método 3: Buscando en journalctl..."
journalctl -u secureguard-backend --since "7 days ago" --no-pager 2>/dev/null | \
    grep -i "hr@secureguard.local" | \
    grep -i "reports" | \
    tail -20

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Encontrado! HR SÍ accede a reports"
    echo ""
else
    echo "❌ No encontrado en journalctl"
    echo ""
fi

echo "=================================================="
echo ""
echo "📋 RESUMEN:"
echo ""
echo "Si viste líneas con 'hr@secureguard.local' y 'reports' arriba:"
echo "  → HR SÍ usa reports"
echo "  → Recomendación: Opción C (Deploy Seguro)"
echo ""
echo "Si NO viste ninguna línea:"
echo "  → HR NO usa reports"
echo "  → Recomendación: Opción B (RBAC Estricto)"
echo ""
echo "=================================================="
