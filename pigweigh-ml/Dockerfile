FROM python:3.11-slim

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        libgl1 \
        libglib2.0-0 && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY pigweigh-ml/pyproject.toml ./

RUN pip install --no-cache-dir uv && \
    uv pip install --system --no-cache -r pyproject.toml

COPY pigweigh-ml/model.py pigweigh-ml/main.py ./
COPY pigweigh-ml/models/ ./models/

ENV DEBUG=False \
    ALLOWED_ORIGINS="*" \
    PORT=8000

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
