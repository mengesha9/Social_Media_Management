#!/bin/bash 
# Simple script to set up SSH tunnels to the monitoring services 
 
if [ $# -ne 1 ]; then 
  echo "Usage: $0 user@server" 
  echo "Example: $0 adminuser@172.234.215.64" 
  exit 1 
fi 
 
SERVER=$1 
 
# Kill any existing SSH tunnels to the same server 
echo "Cleaning up any existing tunnels..." 
pkill -f "ssh.*-L.*$SERVER" 2>/dev/null 
sleep 1 
 
echo "Setting up tunnels to $SERVER monitoring services..." 
 
# Set up SSH tunnels for all monitoring services (using explicit IPv4) 
ssh -N -L 3001:127.0.0.1:3001 -L 3002:127.0.0.1:3002 -L 9091:127.0.0.1:9091 -L 9094:127.0.0.1:9094 -L 8888:127.0.0.1:8888 -L 8081:127.0.0.1:8081 -L 9100:127.0.0.1:9100 -L 3100:127.0.0.1:3100 $SERVER & 
 
TUNNEL_PID=$! 
 
# Give SSH a moment to establish connection 
sleep 2 
 
echo "Tunnels established with PID $TUNNEL_PID" 
echo "" 
echo "=== Infrastructure Monitoring ===" 
echo "  Grafana:       http://localhost:3001  (Metrics & Dashboards)" 
echo "  Prometheus:    http://localhost:9091  (Metrics Database)" 
echo "  Alertmanager:  http://localhost:9094  (Alert Management)" 
echo "  Dozzle:        http://localhost:8888  (Docker Logs)" 
echo "  cAdvisor:      http://localhost:8081  (Container Metrics)" 
echo "  Node Exporter: http://localhost:9100  (System Metrics)" 
echo "" 
echo "All services are accessible without authentication" 
echo "Press Ctrl+C to close all tunnels" 
 
# Trap Ctrl+C to cleanly close the tunnel 
trap "kill $TUNNEL_PID 2>/dev/null; echo 'All tunnels closed'; exit 0" INT 
wait $TUNNEL_PID 