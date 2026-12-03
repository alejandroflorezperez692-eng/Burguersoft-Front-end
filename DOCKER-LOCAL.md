# Burguersoft — paquete local con Docker (sin Internet para correos)

Este paquete levanta:

| Servicio | URL local |
|---|---|
| Frontend React | http://localhost:5173 |
| API Laravel | http://localhost:8000/api |
| Mailpit (correo local) | http://localhost:8025 |
| pgAdmin | http://localhost:8081 |
| Reverb (WebSockets) | ws://localhost:8080 |
| IA local (Ollama) | http://localhost:11435/health |
| PostgreSQL | localhost:54321 |

## Requisitos

- Docker Desktop iniciado.
- Los dos repositorios en la misma carpeta:
  - `Burguersoft-Front-end`
  - `Burguersoft-Back-end`

La primera vez Docker descarga las imágenes y las dependencias (requiere Internet una sola vez). Después de eso ya se puede trabajar sin Internet, incluido el envío de códigos de verificación.

## Levantar todo

Desde `Burguersoft-Front-end`:

```powershell
.\docker-local.ps1
```

Ese comando:

1. Crea la red `burguersoft_network` si no existe.
2. Levanta API, PostgreSQL, Reverb, pgAdmin y **Mailpit**.
3. Levanta el frontend.
4. Ejecuta `php artisan storage:link` (imágenes) y limpia cachés de Laravel.

## Códigos de verificación sin Internet

1. Abre el frontend y regístrate o pide recuperar contraseña.
2. Abre **http://localhost:8025**.
3. El correo con el código de 6 dígitos aparece inmediatamente en Mailpit.

No se conecta a Gmail ni a ningún servidor externo: el correo se queda dentro de los contenedores.

## IA local (sin Internet)

El asistente, el escaneo de facturas y la verificación de comprobantes usan **Ollama** dentro de Docker. No requiere Internet después de la primera descarga de modelos.

| Uso | Modelo | Tamaño aprox. |
|---|---|---|
| Chat / asistente | `llama3.2:1b` | 1,3 GB |
| Visión (facturas y comprobantes) | `qwen2.5vl:3b` | 3,2 GB |

- **Modo local forzado:** en `Burguersoft-Back-end/.env`, `AI_LOCAL_ONLY=true` usa siempre Ollama. Con `false` intenta primero Gemini y cae a Ollama si no hay red.
- **Salud:** http://localhost:11435/health debe devolver `"ollama": "conectado"`.
- **Ajustes de rendimiento** (en `.env`): `OLLAMA_NUM_CTX=8192` (contexto suficiente para el prompt), `OLLAMA_NUM_THREADS=4` (núcleos físicos del equipo), `OLLAMA_KEEP_ALIVE=5m` (mantiene el modelo cargado) y `OLLAMA_MAX_LOADED_MODELS=1` (un solo modelo en memoria).
- **Velocidad:** el equipo corre la IA solo con CPU. La primera pregunta tras reiniciar tarda más porque carga el modelo; luego se mantiene caliente 5 minutos. Las preguntas de datos frecuentes (stock bajo, promociones vigentes, gasto por proveedor) de los roles de personal se responden directo desde la base de datos, sin esperar al modelo.
- **Descarga de modelos:** `ollama_pull` omite los modelos que ya existen, así que el arranque funciona sin Internet. Si falta un modelo y no hay red, el asistente avisa en lugar de bloquear el arranque.
- **Disco:** los modelos ocupan ~5 GB. Si el disco del sistema se llena, Docker/WSL puede fallar; libera espacio con `docker builder prune -f` y `docker image prune -f`.

## Si las imágenes no cargan

```powershell
docker compose -f ..\Burguersoft-Back-end\docker-compose.yml exec -T api php artisan storage:link
```

## Reiniciar la base de datos con datos demo

```powershell
.\docker-local.ps1 -Fresh
```

## Apagar

```powershell
.\docker-local.ps1 -Down
```
