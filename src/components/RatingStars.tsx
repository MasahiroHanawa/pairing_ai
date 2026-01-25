interface Props {
  rating: number;
  size?: "sm" | "md" | "lg";
}

export function RatingStars({ rating, size = "md" }: Props) {
  const sizeClasses = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-xl",
  };

  return (
    <span className={`text-yellow-500 ${sizeClasses[size]}`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star}>{star <= rating ? "★" : "☆"}</span>
      ))}
    </span>
  );
}
