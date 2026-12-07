const Meta = ({
  title,
  description,
}: {
  title: string;
  description?: string;
}) => {
  return (
    <>
      <title>{`${title} - JOE Green`}</title>
      <meta property="og:title" content={`${title} - JOE Green`} />
      {description && <meta name="description" content={description} />}
    </>
  );
};

export default Meta;
