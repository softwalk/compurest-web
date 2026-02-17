import { z } from 'zod';

export const consumoSchema = z.object({
    cuentaId: z.number().int().positive().optional(), // Can be optional if only using body for params? No, usually in body.
    cuenta_id: z.number().int().positive('ID de cuenta inválido'), // Add snake_case version used in controller
    productoId: z.number().int().positive().optional(),
    producto_id: z.number().int().positive('ID de producto inválido'),
    cantidad: z.number().int().positive('La cantidad debe ser mayor a 0').default(1),
    notas: z.string().max(255).optional(),
    // For stock overrides
    claveDesbloqueo: z.string().optional(),
    gerente_clave: z.string().optional() // Add snake_case version
});
