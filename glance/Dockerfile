FROM node:20-slim AS base

WORKDIR /app
COPY package*.json ./

FROM base AS dev
RUN npm install
COPY . .
ENV PORT=4200
EXPOSE 4200
CMD ["npm", "run", "start:docker", "--", "--host", "0.0.0.0"]

FROM base AS build
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.29-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/glance/browser /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

FROM nginx:1.29-alpine AS railway
COPY nginx.railway.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/glance/browser /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
