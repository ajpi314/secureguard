# DigitalOcean (Ubuntu 24.04) - Despliegue rapido

Este guia usa Docker Compose con los archivos de `deploy/`.

## 1) Crear droplet
- Imagen: Ubuntu 24.04
- Region sugerida: `sfo3` (latencia OK para Chile)
- Tamaño minimo: 1-2 GB RAM
- Agrega tu SSH key

## 2) Instalar Docker y Compose
```bash
sudo apt update && sudo apt -y upgrade
sudo apt -y install ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update
sudo apt -y install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
```
Reinicia sesion SSH para aplicar el grupo `docker`.

## 3) Subir el repo
```bash
git clone <TU_REPO> secureguard
cd secureguard
```

## 4) Crear .env de produccion
Copia el ejemplo y reemplaza valores:
```bash
cp deploy/.env.example deploy/.env.production
```

Campos clave (ejemplo):
```
POSTGRES_USER=secureguard
POSTGRES_PASSWORD=CAMBIA_ESTE_PASSWORD_LARGO
POSTGRES_DB=secureguard
API_KEY=CAMBIA_ESTE_API_KEY
JWT_SECRET=CAMBIA_ESTE_JWT
PASSWORD_SALT=CAMBIA_ESTE_SALT
ALERT_FROM=alerts@tu-dominio.com
ALERT_EMAIL=ops@tu-dominio.com
PUBLIC_BASE_URL=http://TU_IP_PUBLICA
VITE_API_URL=http://TU_IP_PUBLICA
VITE_API_KEY=CAMBIA_ESTE_API_KEY
VITE_USE_MOCKS=false
```

## 5) Levantar servicios
```bash
docker compose -f deploy/docker-compose.yml --env-file deploy/.env.production up -d --build
```

## 6) Verificar
```bash
curl http://TU_IP_PUBLICA/api/health
```
Deberia responder `status=ok`.

## 7) Firewall (opcional)
```bash
sudo ufw allow OpenSSH
sudo ufw allow 80
sudo ufw enable
```

## Nota sobre dominio y SSL
Sin dominio, usa la IP publica. Cuando tengas dominio, se puede agregar SSL
con Nginx + Let's Encrypt y mover el dashboard a `https://tu-dominio`.
