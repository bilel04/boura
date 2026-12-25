// Comme le serveur et la CI : une Date passée au pilote PostgreSQL est écrite à
// l'heure du processus, alors que les colonnes attendent de l'UTC.
module.exports = () => {
  process.env.TZ = 'UTC';
};
