# Stage 1: Build
FROM node:24 AS builder

WORKDIR /usr/app

COPY . .

RUN yarn install --frozen-lockfile

# public variables of the frontend: the .env file is not in the Docker build
ARG VITE_AUTH_SERVICE_ORIGIN
ARG VITE_GAME_SERVICE_ORIGIN

RUN yarn build

# Stage 2: Nginx
FROM nginx:alpine

COPY --from=builder /usr/app/packages/frontend/dist /usr/share/nginx/html

COPY /packages/frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
