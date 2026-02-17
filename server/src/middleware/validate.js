/**
 * Zod Validation Middleware Factory
 * Usage: router.post('/something', validate(mySchema), handler)
 */
export function validate(schema) {
    return (req, res, next) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            const errors = result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
            return res.status(400).json({ error: 'Datos inválidos', detalles: errors });
        }
        req.validated = result.data;
        next();
    };
}

/**
 * Validate query params
 */
export function validateQuery(schema) {
    return (req, res, next) => {
        const result = schema.safeParse(req.query);
        if (!result.success) {
            const errors = result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`);
            return res.status(400).json({ error: 'Parámetros inválidos', detalles: errors });
        }
        req.validatedQuery = result.data;
        next();
    };
}

export default validate;
