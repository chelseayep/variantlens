import { Link } from 'react-router-dom';
export default function NotFound() {
  return (
    <div className="explorer-empty">
      <p>Page not found.</p>
      <Link to="/" className="text-button">
        Back to search
      </Link>
    </div>
  );
}