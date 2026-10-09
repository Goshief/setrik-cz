/** Small first-page images for existing documents awaiting ingestion thumbnails. */
const PREPARED_COVERS: Readonly<Record<string,string>> = {
  "c8ac0852-0f1f-42f1-a561-38a702d533ae": "/leaflet-covers/c8ac0852-0f1f-42f1-a561-38a702d533ae.jpg",
  "eb18e766-e56a-464b-8228-663780b17ef5": "/leaflet-covers/eb18e766-e56a-464b-8228-663780b17ef5.jpg",
  "85192d4d-dde3-4148-9588-798059fa792a": "/leaflet-covers/85192d4d-dde3-4148-9588-798059fa792a.jpg",
  "285ddbbd-ce5e-4f3a-a5bf-6e96c34086cd": "/leaflet-covers/285ddbbd-ce5e-4f3a-a5bf-6e96c34086cd.jpg",
  "81a822e3-2c24-440e-afe4-50d2ec398aca": "/leaflet-covers/81a822e3-2c24-440e-afe4-50d2ec398aca.jpg",
  "f373da35-b5fc-44b2-9a30-f24764b3b0ea": "/leaflet-covers/f373da35-b5fc-44b2-9a30-f24764b3b0ea.jpg",
};
export function preparedLeafletCover(id:string):string|null { return PREPARED_COVERS[id.toLowerCase()] ?? null; }
