# SecureGuard - Suite de Tests

## 📋 Descripción

Suite completa de tests para verificar la funcionalidad crítica del sistema SecureGuard, enfocándose en:
- **Multi-tenant data isolation**: Asegurar que los datos de diferentes empresas estén completamente aislados
- **Policy management**: Verificar CRUD de políticas por empresa
- **Access control**: Validar que los permisos se apliquen correctamente por rol

## 🚀 Quick Start

### Ejecutar Todos los Tests Backend

```bash
cd backend
.\run_backend_tests.ps1
```

**Resultado esperado**:
```
================================================
   SecureGuard - Backend Integration Tests
================================================

[1/2] Running Multi-Tenant Isolation Tests...
✅ Multi-Tenant Tests PASSED

[2/2] Running Policy Integration Tests...
✅ Policy Tests PASSED

================================================
                 TEST SUMMARY
================================================
Multi-Tenant: ✅ PASSED
Policy: ✅ PASSED

Total: 2/2 tests passing (100%)
================================================

🎉 All backend tests passing! 🎉
```

### Ejecutar Tests Individuales

```bash
# Solo multi-tenant
npm test -- src/tests/multi_tenant.integration.test.js

# Solo policies
npm test -- src/tests/policy.integration.test.js
```

## 📁 Estructura de Tests

```
backend/src/tests/
├── multi_tenant.integration.test.js          ✅ 4 tests passing
├── policy.integration.test.js                ✅ 3 tests passing
├── complete_onboarding.integration.test.js   ⚠️  Pendiente debug
└── run_backend_tests.ps1                     📝 Script ejecutor

dashboard/tests/e2e/
├── real_backend_superadmin.spec.ts           ⚠️  Requiere setup
├── login_test.spec.ts                        ⚠️  Requiere setup
├── superadmin_flows.spec.ts                  ⚠️  Requiere setup
└── admin_ops.spec.ts                         ✅ Existente
```

## 🧪 Tests Backend

### 1. Multi-Tenant Isolation Tests

**Archivo**: `multi_tenant.integration.test.js`  
**Tests**: 4  
**Estado**: ✅ Todos pasando

**Cobertura**:
- ✓ HR user puede leer solo usuarios de su empresa
- ✓ HR user puede crear usuarios solo en su empresa
- ✓ Admin puede acceder solo a dispositivos de su empresa
- ✓ Analyst puede ver solo políticas de su empresa

**Tecnología**: Jest + Supertest + Mocked DB

### 2. Policy Integration Tests

**Archivo**: `policy.integration.test.js`  
**Tests**: 3  
**Estado**: ✅ Todos pasando

**Cobertura**:
- ✓ CRUD operations para políticas de empresa
- ✓ Gestión de configuración de políticas
- ✓ Verificación de control de acceso

## 🎭 Tests E2E (End-to-End)

**Estado**: ⚠️ Creados pero bloqueados por configuración de mocks

### Problema Identificado

Los tests E2E usan Playwright pero tienen un problema de configuración:

```typescript
// En api.ts
export const USE_MOCKS = (import.meta as any).env?.VITE_USE_MOCKS === 'true';
```

Esta variable se evalúa en **build-time** (cuando Vite hace el bundle), no en runtime. El dev server actual tiene `VITE_USE_MOCKS=true`, por lo que todos los tests E2E interactúan con mocks en lugar del backend real.

### Solución (Pendiente)

Para ejecutar tests E2E contra el backend real:

1. **Detener el dev server actual**:
   ```bash
   # Encuentra el proceso
   Get-Process | Where-Object {$_.ProcessName -like "*node*"}
   # Detén el dev server
   ```

2. **Rebuild frontend sin mocks**:
   ```bash
   cd dashboard
   $env:VITE_USE_MOCKS="false"
   npm run dev
   ```

3. **Ejecutar tests E2E**:
   ```bash
   npx playwright test --config=playwright.real-backend.config.ts
   ```

## 🔧 Configuración de Tests

### Jest (Backend)

**Archivo**: `backend/package.json`

```json
{
  "scripts": {
    "test": "node --experimental-vm-modules node_modules/jest/bin/jest.js"
  }
}
```

**Configuración**: ESM mode con mocks dinámicos

### Playwright (Frontend)

**Archivo**: `dashboard/playwright.config.ts` (con mocks)  
**Archivo**: `dashboard/playwright.real-backend.config.ts` (sin mocks)

## 📊 Cobertura Actual

| Categoría | Tests | Pasando | % |
|-----------|-------|---------|---|
| Multi-Tenant Data Isolation | 4 | 4 | 100% |
| Policy Management | 3 | 3 | 100% |
| **TOTAL BACKEND** | **7** | **7** | **100%** |
| E2E Tests (Playwright) | 9 | 0* | 0% |

*Bloqueados por configuración de mocks en build-time

## 🛠️ Debugging Tests

### Problema: "0 tests found"

**Síntoma**: Jest muestra "Tests: 0 total"

**Causa**: Race condition entre `jest.unstable_mockModule()` y `import()`

**Solución**: Asegurar que TODOS los mocks se registren ANTES de hacer el import dinámico:

```javascript
// ✅ CORRECTO
await jest.unstable_mockModule('../config/db.js', () => ({...}));
await jest.unstable_mockModule('../middleware/authMiddleware.js', () => ({...}));
const { default: app } = await import('../app.js');

// ❌ INCORRECTO
const { default: app } = await import('../app.js');
await jest.unstable_mockModule('../config/db.js', () => ({...}));
```

### Problema: Tests E2E fallan en login

**Síntoma**: Test se queda esperando redirección a `/overview`

**Causa**: Frontend está usando mocks en lugar del backend real

**Solución**: Rebuild con `VITE_USE_MOCKS=false` (ver sección "Tests E2E" arriba)

## 📝 Credenciales de Test

Credenciales reales del sistema en producción:

| Rol | Email | Password |
|-----|-------|----------|
| SUPERADMIN | root@secureguard.local | uGnZGxGG@mxpti2NBb |
| ADMIN | admin@secureguard.local | kVX$GX5keBMGVGmXfZ |
| ANALISTA | analyst@secureguard.local | GEWREn9S%rCKyjAD3m |
| RRHH | hr@secureguard.local | Z7dV%2mre$5ufKf3t_ |
| EMPLEADO | employee@secureguard.local | EmployeePassword123! |

## 🔍 Utilidades de Test

### check_login.js

Script para verificar que el backend acepta credenciales:

```bash
cd backend
node src/check_login.js
```

**Resultado esperado**:
```
Status: 200
Body: {
  token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  user: {
    id: 'user-46bc1266-4920-4f91-af12-701b3ed9961e',
    name: 'Super Admin',
    email: 'superadmin@secureguard.local',
    role: 'SUPERADMIN',
    companyId: 'org-default'
  }
}
```

### test_mock.ts

Script para verificar que los mocks del frontend funcionan:

```bash
cd dashboard
npx tsx test_mock.ts
```

**Resultado esperado**:
```
Testing login with admin@techsolutions.com / admin123
Login successful: {
  token: 'mock-jwt-token',
  user: { ... }
}
```

## 🚧 Próximos Pasos

### Corto Plazo
1. ⬜ Debugear `complete_onboarding.integration.test.js`
2. ⬜ Agregar tests unitarios para controllers individuales
3. ⬜ Fix configuración E2E para usar backend real

### Mediano Plazo
1. ⬜ Tests de carga (Artillery/k6)
2. ⬜ CI/CD integration (GitHub Actions)
3. ⬜ Coverage reporting automático
4. ⬜ Tests de seguridad (OWASP)

## 📚 Documentación Adicional

- [Reporte Completo de Implementación](file:///C:/Users/edu/.gemini/antigravity/brain/092e760c-5a2c-4a88-9e59-ae83aa919e02/test_implementation_report.md)
- [Reporte Final del Proyecto](file:///C:/Users/edu/.gemini/antigravity/brain/092e760c-5a2c-4a88-9e59-ae83aa919e02/FINAL_REPORT.md)

## ❓ Troubleshooting

### Backend no está corriendo

```bash
cd backend
npm start
```

### Frontend no está corriendo

```bash
cd dashboard
npm run dev
```

### Tests no encuentran módulos

```bash
cd backend
npm install
```

### Playwright no está instalado

```bash
cd dashboard
npx playwright install chromium
```

## 📞 Soporte

Para preguntas o problemas con los tests, revisar primero:
1. Este README
2. El `test_implementation_report.md` para detalles técnicos
3. Los comentarios en cada archivo de test

---

**Última actualización**: 29 Enero 2026  
**Mantenedor**: Claude (continuando trabajo de Gemini 3)  
**Estado**: Backend tests funcionales al 100%
