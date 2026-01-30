FROM node:22-bookworm-slim AS build

WORKDIR /app/dashboard

ARG VITE_API_URL
ARG VITE_API_KEY
ARG VITE_USE_MOCKS

ENV VITE_API_URL=$VITE_API_URL
ENV VITE_API_KEY=$VITE_API_KEY
ENV VITE_USE_MOCKS=$VITE_USE_MOCKS

COPY dashboard/package.json dashboard/package-lock.json ./
RUN npm ci

COPY dashboard ./
RUN npm run build

FROM nginx:1.25-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dashboard/dist /usr/share/nginx/html
EXPOSE 80 443
