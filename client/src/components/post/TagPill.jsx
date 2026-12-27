import { Link } from 'react-router-dom';

const TagPill = ({ tag }) => {
  if (!tag?.slug) return null;

  return (
    <Link to={`/tag/${tag.slug}`} className="tag-pill">
      #{tag.name}
    </Link>
  );
};

export default TagPill;
