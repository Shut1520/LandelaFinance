FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY Web/code/frontend/package*.json ./
RUN npm ci
COPY Web/code/frontend/index.html Web/code/frontend/vite.config.js ./
COPY Web/code/frontend/.storybook ./.storybook
COPY Web/code/frontend/public ./public
COPY Web/code/frontend/src ./src
RUN npm run build

FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    FINTRACK_DATA_DIR=/opt/landela/data \
    FINTRACK_FRONTEND_DIR=/opt/landela/frontend/dist
WORKDIR /opt/landela/backend
COPY Web/code/backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && groupadd --gid 10001 landela \
    && useradd --uid 10001 --gid 10001 landela \
    && install -d -o landela -g landela /opt/landela/data
COPY Web/code/backend/app ./app
COPY Web/code/backend/database ./database
COPY --from=frontend /build/dist /opt/landela/frontend/dist
USER landela
CMD ["sh", "-ec", ": \"${FINTRACK_BETA_ID:?}\" \"${FINTRACK_BETA_ORIGIN:?}\" \"${FINTRACK_DATABASE_URL:?}\" \"${FORWARDED_ALLOW_IPS:?}\"; exec uvicorn app.main:app --host 0.0.0.0 --port \"${PORT:-10000}\" --proxy-headers"]
