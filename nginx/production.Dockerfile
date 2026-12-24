FROM nginx:1.27-alpine

COPY nginx/production.conf /etc/nginx/conf.d/default.conf
COPY backend/public/ /var/www/html/public/
