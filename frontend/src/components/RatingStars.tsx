import { RATINGS } from '../types';
import type { Rating } from '../types';

interface RatingStarsProps {
  rating: Rating;
}

/** Read-only rating: stars for sighted users, plain text for screen readers. */
export function RatingStars({ rating }: RatingStarsProps) {
  return (
    <p className="rating-stars">
      <span aria-hidden="true">
        {RATINGS.map((value) => (
          <span key={value} className={value <= rating ? 'star is-filled' : 'star'}>
            {value <= rating ? '★' : '☆'}
          </span>
        ))}
      </span>
      <span className="visually-hidden">Rating: {rating} out of 5</span>
    </p>
  );
}
