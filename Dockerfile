FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy the rest of the application
COPY . .

# Expose port (Cloud Run sets the PORT env var, typically to 8080)
EXPOSE 8080

# Start the server
CMD ["npm", "start"]
