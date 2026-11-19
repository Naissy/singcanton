export type AnnotationIssue = { type: 'checked-tone-review'; index: number; character: string; reading: string };
export type Review = { status: 'pending' | 'reviewed'; reviewer?: string; reviewed_at?: string; note?: string; issues?: AnnotationIssue[] };
export type Provenance = { source_id: string; revision: string; locator: string; modifications: string[] };
export type Unit = { character: string; jyutping: string };
export interface Reading { id: string; text: string; jyutping: string; units: Unit[]; original_units: Unit[]; translation: string; audio_id: string; provenance: Provenance; review: Review }
export interface Category { id: string; kind: 'scenario' | 'vocabulary'; title: string }
export interface Lesson { id: string; category_id: string; title: string; level: number; line_ids: string[]; order?: number; icon?: string; hue?: number; preview_sentence_id?: string; featured?: boolean }
export interface DialogueLine extends Reading { lesson_id: string; order: number; speaker: string; vocabulary_ids: string[] }
export interface Vocabulary extends Reading { category_id: string; color?: string; number?: number }
export interface JyutpingSyllable extends Reading { kind: 'initial' | 'final' | 'tone'; initial: string; final: string; tone: number; contour: [number, number]; tone_name: string }
export interface AudioAsset { id: string; kind: 'system-tts'; source_id: string; language: 'yue-HK'; redistribution: 'not-stored' }
export interface Content { version: 1; categories: Category[]; lessons: Lesson[]; dialogue_lines: DialogueLine[]; vocabulary: Vocabulary[]; jyutping_syllables: JyutpingSyllable[]; audio_assets: AudioAsset[] }
