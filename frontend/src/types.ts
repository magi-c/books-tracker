export const RATINGS = [1, 2, 3, 4, 5] as const;

export type Rating = (typeof RATINGS)[number];

export interface Book {
  /** Assigned by the backend. */
  id: number;
  title: string;
  author: string;
  rating: Rating;
}

/** Book data entered in the form, before it gets an id. */
export type BookDraft = Omit<Book, 'id'>;
