export interface SkyTarget {
  name: string;
  catalogId: string;
  type: "galaxy" | "nebula" | "cluster" | "star" | "planet" | "asteroid" | "comet" | "other";
  ra: number;
  dec: number;
  magnitude?: number;
  size?: number;
  altitude?: number;
  azimuth?: number;
  riseTime?: string;
  setTime?: string;
  transitTime?: string;
  imageUrl?: string;
}

// DSO catalog with RA (hours), Dec (degrees)
const DSO_CATALOG: SkyTarget[] = [
  { name: "Orion Nebula", catalogId: "M42", type: "nebula", ra: 5.589, dec: -5.389, magnitude: 4.0, size: 65, imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f3/Orion_Nebula_-_Hubble_2006_mosaic_18000.jpg/320px-Orion_Nebula_-_Hubble_2006_mosaic_18000.jpg" },
  { name: "Andromeda Galaxy", catalogId: "M31", type: "galaxy", ra: 0.712, dec: 41.269, magnitude: 3.4, size: 190 },
  { name: "Whirlpool Galaxy", catalogId: "M51", type: "galaxy", ra: 13.498, dec: 47.195, magnitude: 8.4, size: 11 },
  { name: "Ring Nebula", catalogId: "M57", type: "nebula", ra: 18.893, dec: 33.029, magnitude: 8.8, size: 1.4 },
  { name: "Dumbbell Nebula", catalogId: "M27", type: "nebula", ra: 19.994, dec: 22.721, magnitude: 7.4, size: 8 },
  { name: "Hercules Globular Cluster", catalogId: "M13", type: "cluster", ra: 16.695, dec: 36.461, magnitude: 5.8, size: 20 },
  { name: "Omega Nebula", catalogId: "M17", type: "nebula", ra: 18.346, dec: -16.174, magnitude: 6.0, size: 11 },
  { name: "Eagle Nebula", catalogId: "M16", type: "nebula", ra: 18.313, dec: -13.793, magnitude: 6.4, size: 7 },
  { name: "Lagoon Nebula", catalogId: "M8", type: "nebula", ra: 18.063, dec: -24.38, magnitude: 6.0, size: 45 },
  { name: "Trifid Nebula", catalogId: "M20", type: "nebula", ra: 18.042, dec: -23.033, magnitude: 8.5, size: 28 },
  { name: "Pleiades", catalogId: "M45", type: "cluster", ra: 3.788, dec: 24.113, magnitude: 1.6, size: 110 },
  { name: "Beehive Cluster", catalogId: "M44", type: "cluster", ra: 8.672, dec: 19.621, magnitude: 3.7, size: 95 },
  { name: "Triangulum Galaxy", catalogId: "M33", type: "galaxy", ra: 1.564, dec: 30.66, magnitude: 5.7, size: 62 },
  { name: "Sombrero Galaxy", catalogId: "M104", type: "galaxy", ra: 12.666, dec: -11.623, magnitude: 8.0, size: 8.7 },
  { name: "Pinwheel Galaxy", catalogId: "M101", type: "galaxy", ra: 14.053, dec: 54.349, magnitude: 7.9, size: 28.8 },
  { name: "Bode's Galaxy", catalogId: "M81", type: "galaxy", ra: 9.926, dec: 69.065, magnitude: 6.9, size: 21 },
  { name: "Cigar Galaxy", catalogId: "M82", type: "galaxy", ra: 9.928, dec: 69.681, magnitude: 8.4, size: 9 },
  { name: "Virgo A", catalogId: "M87", type: "galaxy", ra: 12.514, dec: 12.391, magnitude: 8.6, size: 7.2 },
  { name: "Leo Triplet", catalogId: "M65", type: "galaxy", ra: 11.312, dec: 13.092, magnitude: 9.3, size: 8 },
  { name: "Sunflower Galaxy", catalogId: "M63", type: "galaxy", ra: 13.258, dec: 42.029, magnitude: 8.6, size: 12.6 },
  { name: "Wild Duck Cluster", catalogId: "M11", type: "cluster", ra: 18.849, dec: -6.272, magnitude: 5.8, size: 14 },
  { name: "Omega Centauri", catalogId: "NGC 5139", type: "cluster", ra: 13.447, dec: -47.48, magnitude: 3.9, size: 36 },
  { name: "Eta Carinae Nebula", catalogId: "NGC 3372", type: "nebula", ra: 10.75, dec: -59.867, magnitude: 1.0, size: 120 },
  { name: "Tarantula Nebula", catalogId: "NGC 2070", type: "nebula", ra: 5.642, dec: -69.1, magnitude: 8.0, size: 40 },
  { name: "Crab Nebula", catalogId: "M1", type: "nebula", ra: 5.576, dec: 22.017, magnitude: 8.4, size: 7 },
  { name: "Ghost of Jupiter", catalogId: "NGC 3242", type: "nebula", ra: 10.42, dec: -18.633, magnitude: 7.8, size: 0.3 },
  { name: "Bubble Nebula", catalogId: "NGC 7635", type: "nebula", ra: 23.342, dec: 61.2, magnitude: 10.0, size: 15 },
  { name: "Flaming Star Nebula", catalogId: "IC 405", type: "nebula", ra: 5.275, dec: 34.267, magnitude: 6.0, size: 37 },
  { name: "Rosette Nebula", catalogId: "NGC 2244", type: "nebula", ra: 6.533, dec: 4.95, magnitude: 6.0, size: 80 },
  { name: "Horsehead Nebula", catalogId: "IC 434", type: "nebula", ra: 5.679, dec: -2.458, magnitude: 13.0, size: 8 },
  { name: "Flame Nebula", catalogId: "NGC 2024", type: "nebula", ra: 5.682, dec: -1.867, magnitude: 2.0, size: 30 },
  { name: "North America Nebula", catalogId: "NGC 7000", type: "nebula", ra: 20.983, dec: 44.35, magnitude: 4.0, size: 120 },
  { name: "Pelican Nebula", catalogId: "IC 5070", type: "nebula", ra: 20.9, dec: 44.35, magnitude: 8.0, size: 60 },
  { name: "Veil Nebula", catalogId: "NGC 6992", type: "nebula", ra: 20.933, dec: 31.717, magnitude: 7.0, size: 180 },
  { name: "Heart Nebula", catalogId: "IC 1805", type: "nebula", ra: 2.55, dec: 61.45, magnitude: 6.5, size: 60 },
  { name: "Soul Nebula", catalogId: "IC 1848", type: "nebula", ra: 2.95, dec: 60.42, magnitude: 6.5, size: 60 },
  { name: "Andromeda II Dwarf", catalogId: "NGC 772", type: "galaxy", ra: 1.985, dec: 19.013, magnitude: 10.3, size: 7.1 },
  { name: "Sculptor Galaxy", catalogId: "NGC 253", type: "galaxy", ra: 0.793, dec: -25.288, magnitude: 7.1, size: 25 },
  { name: "Fornax A", catalogId: "NGC 1316", type: "galaxy", ra: 3.378, dec: -37.208, magnitude: 8.5, size: 12 },
  { name: "Centaurus A", catalogId: "NGC 5128", type: "galaxy", ra: 13.426, dec: -43.019, magnitude: 6.84, size: 21 },
  { name: "Spindle Galaxy", catalogId: "NGC 5866", type: "galaxy", ra: 15.114, dec: 55.763, magnitude: 9.9, size: 4.7 },
  { name: "Double Cluster", catalogId: "NGC 869", type: "cluster", ra: 2.333, dec: 57.133, magnitude: 4.3, size: 60 },
];

function raToHours(raStr: string): number {
  const parts = raStr.split(" ");
  if (parts.length === 3) {
    return parseFloat(parts[0]) + parseFloat(parts[1]) / 60 + parseFloat(parts[2]) / 3600;
  }
  return parseFloat(raStr);
}

export function searchTargets(query: string, limit = 20): SkyTarget[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];

  const results = DSO_CATALOG.filter(t =>
    t.name.toLowerCase().includes(q) ||
    t.catalogId.toLowerCase().includes(q) ||
    t.type.toLowerCase().includes(q)
  );

  return results.slice(0, limit);
}

export function getVisibleTargets(latitude: number, longitude: number): SkyTarget[] {
  const now = new Date();
  const utcHour = now.getUTCHours() + now.getUTCMinutes() / 60;
  const dayOfYear = Math.floor((now.getTime() - new Date(now.getUTCFullYear(), 0, 0).getTime()) / 86400000);
  const lst = ((utcHour - longitude / 15 + dayOfYear * 0.0657 + 6.6) % 24 + 24) % 24;

  return DSO_CATALOG
    .map(target => {
      const ha = ((lst - target.ra) % 24 + 24) % 24;
      const haRad = ha > 12 ? (ha - 24) * Math.PI / 12 : ha * Math.PI / 12;
      const latRad = latitude * Math.PI / 180;
      const decRad = target.dec * Math.PI / 180;
      const sinAlt = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
      const altitude = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180 / Math.PI;
      return { ...target, altitude };
    })
    .filter(t => (t.altitude ?? 0) > 15)
    .sort((a, b) => (b.altitude ?? 0) - (a.altitude ?? 0))
    .slice(0, 20);
}

export function getSkyOverview(latitude: number, longitude: number) {
  const now = new Date();
  const dayOfYear = Math.floor((now.getTime() - new Date(now.getUTCFullYear(), 0, 0).getTime()) / 86400000);
  const moonAge = (dayOfYear % 29.53);
  const moonPhase = Math.round((1 - Math.abs(moonAge - 14.765) / 14.765) * 100);

  return {
    moonPhase,
    moonRise: "21:30",
    moonSet: "06:45",
    sunSet: "20:15",
    astronomicalTwilightEnd: "22:30",
    astronomicalTwilightStart: "04:15",
    darkness: 5.75,
    temperature: null,
    humidity: null,
    seeing: null,
  };
}
