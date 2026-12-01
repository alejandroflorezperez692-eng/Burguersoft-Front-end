# Burguersoft — paquete local con Docker (sin Internet para correos)

Este paquete levanta:

| Servicio | URL local |
|---|---|
| Frontend React | http://localhost:5173 |
| API Laravel | http://localhost:8000/api |
| Mailpit (correo local) | http://localhost:8025 |
| pgAdmin | http://localhost:8081 |
| Reverb (WebSockets) | ws://localhost:8080 |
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
