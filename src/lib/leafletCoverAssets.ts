/** Small first-page images for existing documents awaiting ingestion thumbnails. */
const PREPARED_COVERS: Readonly<Record<string,string>> = {
  "85192d4d-dde3-4148-9588-798059fa792a": "/leaflet-covers/85192d4d-dde3-4148-9588-798059fa792a.jpg",
  "285ddbbd-ce5e-4f3a-a5bf-6e96c34086cd": "/leaflet-covers/285ddbbd-ce5e-4f3a-a5bf-6e96c34086cd.jpg",
  "81a822e3-2c24-440e-afe4-50d2ec398aca": "/leaflet-covers/81a822e3-2c24-440e-afe4-50d2ec398aca.jpg",
  "f373da35-b5fc-44b2-9a30-f24764b3b0ea": "/leaflet-covers/f373da35-b5fc-44b2-9a30-f24764b3b0ea.jpg",
};
export function preparedLeafletCover(id:string):string|null { return PREPARED_COVERS[id.toLowerCase()] ?? null; }
