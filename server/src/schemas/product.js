import { z } from 'zod';

export const productSchema = z.object({
    nombre: z.string().min(3, 'El nombre debe tener al menos 3 caracteres'),
    precio: z.number().min(0, 'El precio no puede ser negativo'),
    costo: z.number().min(0).optional(),
    categoria: z.string().optional(),
    stock_actual: z.number().int().optional(),
    activo: z.number().int().min(0).max(1).optional()
});

export const productUpdateSchema = productSchema.partial();
