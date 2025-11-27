import sequelize from '../config/database.js';
import Article from '../models/Article.js';

const migrate = async () => {
  try {
    await sequelize.authenticate();
    console.log('Database connection established.');

    await Article.sync({ force: false });
    console.log('Articles table created successfully.');

    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error.message);
    process.exit(1);
  }
};

migrate();

