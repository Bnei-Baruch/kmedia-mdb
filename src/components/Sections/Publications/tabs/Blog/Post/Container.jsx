import { useParams } from 'react-router-dom';

import { useBlogPostQuery } from '../../../../../../redux/api/publications';
import Page from './Page';

const BlogPostContainer = () => {
  const { blog, id }                = useParams();
  const { data, isFetching, error } = useBlogPostQuery({ blog, id });

  return (
    <Page
      post={isFetching || error ? null : data}
      wip={isFetching}
      err={error}
    />
  );
};

export default BlogPostContainer;
