# Build Stage
FROM node:18-alpine AS builder
WORKDIR /app
COPY package.json ./
# Create a dummy yarn.lock or package-lock.json if missing to avoid warnings, 
# but since we are not running npm install in the script, we rely on the user or the build process.
# For this demo, we will run npm install.
RUN npm install
COPY . .
RUN npm run build

# Run Stage
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
