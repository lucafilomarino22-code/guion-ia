# Motor de guiones local

`bash inference/start.sh` prepara y ejecuta [llama.cpp b13718](https://github.com/ggml-org/llama.cpp/releases/tag/b13718) en Linux x86_64. Usa [Qwen3-4B-Instruct-2507](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507), con [pesos GGUF Q4_K_M de Unsloth](https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF). Las licencias del motor y el modelo son MIT y Apache 2.0, respectivamente.

Para adelantar la descarga sin iniciar el servidor, ejecutá `bash inference/setup.sh`. Requiere acceso a GitHub y Hugging Face, Bash, curl, tar, gzip, sha256sum y unos 3 GB de espacio libre. El instalador comprueba las dos descargas con SHA-256. Los pesos y ejecutables quedan fuera del control de versiones. Las siguientes ejecuciones de `start.sh` trabajan sin conexión.

- API local compatible con Chat Completions en `http://127.0.0.1:8787/v1/chat/completions`, modelo `guion`. Comprobación de disponibilidad en `/health`.
- El servicio escucha solo en loopback. Mantenelo detrás del servidor de la aplicación y fuera de la carpeta pública.
- Por defecto usa dos hilos de CPU, un turno de generación a la vez y un contexto de 4096 tokens, compartido entre entrada y respuesta. Podés cambiar los hilos con `LLAMA_THREADS`. Reservá al menos 4 GB de memoria disponibles para el motor.
- El modelo es preentrenado. La aplicación adapta las indicaciones por solicitud. Revisá las afirmaciones verificables antes de publicar el resultado.
