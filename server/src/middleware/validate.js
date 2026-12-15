const validate = (schema, source = 'body') => (req, res, next) => {
  try {
    const parsed = schema.parse(req[source]);
    req[source] = parsed;
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = validate;
