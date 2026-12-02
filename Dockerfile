# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

ARG VITE_POCKETBASE_URL
ENV VITE_POCKETBASE_URL=$VITE_POCKETBASE_URL

# Copy package files
COPY package*.json ./
COPY client/src ./client/src
COPY client/public ./client/public
COPY client/index.html ./client/
COPY vite.config.ts ./
COPY tailwind.config.ts ./
COPY postcss.config.js ./
COPY tsconfig.json ./
COPY components.json ./

# Install dependencies
RUN npm ci

# Build the application
RUN npm run build

# Production stage with nginx
FROM nginx:alpine

# Copy built files to nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx configuration (a template: MARKETING_UPSTREAM is filled in at start)
COPY nginx.conf /etc/nginx/templates/default.conf.template
ENV NGINX_ENVSUBST_FILTER=MARKETING_
# Where /marketing is forwarded (blckbx-growth-dashboard). Nothing listens on
# this default, so /marketing shows "not available" until it is set.
ENV MARKETING_UPSTREAM=http://127.0.0.1:9

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
