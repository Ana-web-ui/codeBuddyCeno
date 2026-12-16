# Mascote 3D (cenourinha)

A cenourinha que aparece no logo e na aba **Lista de peças** é montada em código,
em `components/carrot-mascot.tsx`: corpo laranja, folhas verdes, rostinho e uma
animação leve (balanço, folhas mexendo e piscada). Ao passar o mouse ela dá um pulinho.
Quem usa "reduzir movimento" no sistema vê a cenoura parada.

## Trocar por um modelo feito no Blender

1. Modele a cenoura em pé, olhando para a frente (eixo -Y do Blender).
2. (Opcional) Crie uma animação em loop. Só a primeira animação do arquivo é usada.
3. **Arquivo > Exportar > glTF 2.0**, formato **glTF Binary (.glb)**. Marque
   *Aplicar modificadores* e, se tiver animação, *Animação*.
4. Salve como `public/mascote/cenoura.glb`.
5. Em `components/carrot-mascot.tsx`, troque
   `export const CARROT_MODEL_URL: string | null = null;` por
   `export const CARROT_MODEL_URL: string | null = '/mascote/cenoura.glb';`

O modelo é centralizado e redimensionado sozinho. Se o arquivo não carregar,
a cenoura feita em código continua aparecendo. Mantenha o .glb leve (até ~1 MB).
