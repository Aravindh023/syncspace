FROM node:18-alpine

WORKDIR /app

# Copy backend package files
COPY backend/package*.json ./

# Install dependencies
RUN npm install

# Copy the rest of the application (frontend files + backend code)
COPY . .

# Expose the port the app runs on
EXPOSE 5000

# Start the server
CMD ["node", "backend/server.js"]
