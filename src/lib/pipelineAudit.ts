/**
 * Verze importní pipeline u řádků v `offers_raw`.
 * Statické hodnoty – při změně fází / logiky uprav a případně migruj stará data.
 */
export const PIPELINE_VERSION = "v1" as const;
export const PIPELINE_NOTE = "phase_1_to_4_complete" as const;
