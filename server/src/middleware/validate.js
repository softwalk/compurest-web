import { z } from 'zod';

/**
 * Middleware to validate request body against a Zod schema
 * @param {z.ZodSchema} schema 
 */
export const validateRequest = (schema) => async (req, res, next) => {
    try {
        const validated = await schema.parseAsync(req.body);
        req.body = validated; // Replace body with validated/stripped data
        next();
    } catch (error) {
        if (error instanceof z.ZodError) {
            console.log('🔍 Zod Error:', JSON.stringify(error, null, 2));
            // ZodError issues, sometimes issues is the array
            const issues = error.errors || error.issues || [];
            const details = issues.map(e => `${e.path.join('.')}: ${e.message}`);

            return res.status(400).json({
                error: 'Datos inválidos',
                details
            });
        }
        next(error);
    }
};
