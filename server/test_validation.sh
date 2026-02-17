#!/bin/bash

echo "--- Testing Product Validation ---"

# 1. Invalid Product (Negative Price)
echo "\n1. Sending invalid product (price: -10)..."
curl -s -X POST http://localhost:3001/api/productos \
-H "Content-Type: application/json" \
-d '{"clave":"ZOD_TEST_01", "descripcion":"Test Zod", "precio_venta": -10}'

# 2. Valid Product
echo "\n\n2. Sending valid product..."
curl -s -X POST http://localhost:3001/api/productos \
-H "Content-Type: application/json" \
-d '{"clave":"ZOD_TEST_02", "descripcion":"Test Zod Valid", "precio_venta": 100}'

echo "\n\n--- Testing POS Validation ---"

# 3. Invalid Consumo (Quantity 0)
echo "\n3. Sending invalid consumo (qty: 0)..."
curl -s -X POST http://localhost:3001/api/pos/consumos \
-H "Content-Type: application/json" \
-d '{"cuenta_id":1, "producto_id":1, "cantidad": 0}' 
