import sequelize from '../config/database.js';
import Article from './Article.js';
import Comment from './Comment.js';
import ArticleVersion from './ArticleVersion.js';

Article.hasMany(Comment, { foreignKey: 'articleId', as: 'comments', onDelete: 'CASCADE' });
Comment.belongsTo(Article, { foreignKey: 'articleId', as: 'article' });

Article.hasMany(ArticleVersion, { foreignKey: 'articleId', as: 'versions', onDelete: 'CASCADE' });
ArticleVersion.belongsTo(Article, { foreignKey: 'articleId', as: 'article' });

export { sequelize, Article, Comment, ArticleVersion };
