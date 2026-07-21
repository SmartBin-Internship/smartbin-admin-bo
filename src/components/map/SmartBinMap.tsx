"use client"
import React from 'react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';

import iconRetina from "leaflet/dist/images/marker-icon-2x.png";
import icon from "leaflet/dist/images/marker-icon.png";
import shadow from "leaflet/dist/images/marker-shadow.png";

L.Icon.Default.mergeOptions({
  iconRetinaUrl: iconRetina.src,
  iconUrl: icon.src,
  shadowUrl: shadow.src,
});

// Define the props for your map
interface BinMarker {
  id: string;
  latitude: number;
  longitude: number;
  status: 'available' | 'warning' | 'full' | 'offline';
  name: string;
}

interface SmartBinMapProps {
  bins: BinMarker[];
  center?: [number, number];
  zoom?: number;
}

const SmartBinMap: React.FC<SmartBinMapProps> = ({ 
  bins, 
  center = [11.5564, 104.9282], // Cambodia center
  zoom = 6 
}) => {
  // Map status to a color for the marker
  const getMarkerColor = (status: BinMarker['status']) => {
    switch(status) {
      case 'available': return 'green';
      case 'warning': return 'orange';
      case 'full': return 'red';
      case 'offline': return 'gray';
      default: return 'blue';
    }
  };

  return (
    <MapContainer 
      center={center} 
      zoom={zoom} 
      style={{ height: '500px', width: '100%' }} // Adjust height as needed
    >
      {/* The TileLayer fetches the map background from OpenStreetMap */}
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      
      {/* Render a marker for each bin */}
      {bins.map((bin) => (
        <Marker 
          key={bin.id} 
          position={[bin.latitude, bin.longitude]}
          icon={L.divIcon({ 
            className: 'custom-div-icon', 
            html: `<div style="background-color:${getMarkerColor(bin.status)}; width: 15px; height: 15px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.3);"></div>`,
            iconSize: [15, 15],
            iconAnchor: [7.5, 7.5]
          })}
        >
          <Popup>
            <strong>{bin.name}</strong><br />
            Status: {bin.status.toUpperCase()}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
};

export default SmartBinMap;