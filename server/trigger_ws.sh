#!/bin/bash
# Trigger a kitchen order to test WS
curl -X POST http://localhost:3001/api/cocina \
-H "Content-Type: application/json" \
-d '{
    "cuenta_id": null, 
    "mesa_numero": 99, 
    "items": [{"producto": "Hamburguesa WS Test", "cantidad": 1}],
    "mesero_nombre": "Tester"
}'
