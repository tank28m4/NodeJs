'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('article_versions', {
            id: {
                type: Sequelize.INTEGER,
                primaryKey: true,
                autoIncrement: true,
                allowNull: false
            },
            articleId: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: {
                    model: 'articles',
                    key: 'id'
                },
                onDelete: 'CASCADE'
            },
            version: {
                type: Sequelize.INTEGER,
                allowNull: false
            },
            title: {
                type: Sequelize.STRING,
                allowNull: false
            },
            content: {
                type: Sequelize.TEXT,
                allowNull: false
            },
            attachments: {
                type: Sequelize.JSON,
                defaultValue: []
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: false
            }
        });

        const articles = await queryInterface.sequelize.query(
            'SELECT id, title, content, attachments, "createdAt", "updatedAt" FROM articles',
            { type: queryInterface.sequelize.QueryTypes.SELECT }
        );

        if (articles.length > 0) {
            const now = new Date();
            await queryInterface.bulkInsert(
                'article_versions',
                articles.map(article => ({
                    articleId: article.id,
                    version: 1,
                    title: article.title,
                    content: article.content,
                    attachments: article.attachments || [],
                    createdAt: article.createdAt || now,
                    updatedAt: article.updatedAt || now
                }))
            );
        }

        await queryInterface.removeColumn('articles', 'title');
        await queryInterface.removeColumn('articles', 'content');
        await queryInterface.removeColumn('articles', 'attachments');
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.addColumn('articles', 'title', {
            type: Sequelize.STRING,
            allowNull: false,
            defaultValue: ''
        });
        await queryInterface.addColumn('articles', 'content', {
            type: Sequelize.TEXT,
            allowNull: false,
            defaultValue: ''
        });
        await queryInterface.addColumn('articles', 'attachments', {
            type: Sequelize.JSON,
            defaultValue: []
        });

        const versions = await queryInterface.sequelize.query(
            'SELECT DISTINCT ON ("articleId") "articleId", title, content, attachments FROM article_versions ORDER BY "articleId", version DESC',
            { type: queryInterface.sequelize.QueryTypes.SELECT }
        );

        for (const version of versions) {
            await queryInterface.sequelize.query(
                'UPDATE articles SET title = :title, content = :content, attachments = :attachments WHERE id = :articleId',
                {
                    replacements: {
                        title: version.title,
                        content: version.content,
                        attachments: JSON.stringify(version.attachments || []),
                        articleId: version.articleId
                    }
                }
            );
        }

        await queryInterface.dropTable('article_versions');
    }
};