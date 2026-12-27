# Violin and Bow: Full Size, Plays Its Four Strings, Animated

A full-size violin and its bow on a small wooden stand. The bow plays by itself: long, full strokes over the four open strings, from the lowest to the highest and back. Nobody is shown. The body is arched and hollow. Through the f-hole beside the highest string you can see the sound post. The bass bar and the blocks in the corners are inside too. The design is my own and follows no maker's pattern. There is no label inside, and no name or letter anywhere.

Size (1 Blender unit = 1 meter): the violin is 59.4 cm long, 60.6 cm with its end button. The body is 35.6 cm long and 16.8, 11.2 and 20.6 cm wide at the top, the waist and the bottom. The strings are 32.8 cm long from nut to bridge. The bow is 74.5 cm long. On its stand the violin is 62.7 cm tall, leans back 13 degrees and stands on z = 0. The sizes come from published tables of violin and bow measurements.

The loop is 480 frames at 30 fps (16 seconds): 12 strokes of 40 frames each, a down stroke and an up stroke on every string. To add sound, start each note on these frames:
- Frame 1 down, 41 up: G3, 196.00 Hz (the lowest string)
- Frame 81 down, 121 up: D4, 293.66 Hz
- Frame 161 down, 201 up: A4, 440.00 Hz
- Frame 241 down, 281 up: E5, 659.26 Hz (the highest string)
- Frame 321 down, 361 up: A4
- Frame 401 down, 441 up: D4, and then it starts again

How the bow moves: it stays at a right angle to the string and 2.6 cm from the bridge. Its hair lies on the string in every frame, never more than 0.04 mm deep and never more than 0.01 mm away. In the middle of a stroke it stays at least 1.5 mm clear of the next string. Only as it changes strings does it lie on two at once. Each stroke uses 51 cm of the hair, and in its even middle part the bow moves at 48 cm per second. Real players use about 5 to 100 cm per second, and about 15 for a long, slow note, so this is a lively full stroke.

The string that is played swings from side to side so that you can see it, 7.5 times a second. That is not true to life: a real one swings 196 to 659 times a second, too fast to see, and a sharp corner runs along it from end to end instead of this smooth bend.

For a physics class: on an open string, a wave runs from one end to the other and back once in every swing. On the A string that is 2 x 0.328 m x 440 per second = 289 m/s. On the G string it is 2 x 0.328 m x 196 per second = 129 m/s, because that string is much heavier.

To stop the animation:
1. Go to frame 1 and press A in the 3D view to select everything.
2. Open a Dope Sheet, press A over it, then X > Delete Keyframes. This clears the bow and the strings together. (Object > Animation > Clear Keyframes would leave the strings moving.)
The bow now rests on the G string, and its Location and Rotation read 0.

What you can do (click a part, press N and use the Item tab):
- Pegs: Rotation X turns each of the four, all the way round. They read 0 as saved.
- Bow: move it away and the frog, hair and screw go along. Location X slides it along its stroke.
- Bow Screw: Rotation X turns it.
- Chin Rest, Bridge, the strings and the Stand are parts of their own. Hide or delete what you do not need. The stand goes with one click.
- To lay the violin on a table: stop the animation, move the bow aside, hide Stand, and set Violin to Rotation X -90 and Location Z 0.045 m. Its back then lies on z = 0.
- Belly is a part of its own too, with the bass bar under it. Hide it to look into the body.
Move Violin to move everything except the stand.

Poly count: 48,860 triangles in 25,550 faces, 91% of them quads. The bow is 3,204 of the triangles and the stand 1,488.

Parts: 22 mesh objects: Violin (back, ribs, neck and scroll), Belly, Sound Post, Fingerboard, Bridge, Tailpiece, Fine Tuner, End Button, Chin Rest, four pegs, four strings, Bow, Frog, Bow Hair, Bow Screw and Stand. The pegs and the screw have their origins on their axes. There is no armature, and there are no constraints, modifiers, drivers or scripts.

Materials and textures: 19 Principled BSDF materials and 21 image textures, packed into the .blend. The maple is 4096 x 4096 pixels, the spruce 2560 x 4096, the others 2048 or less. Every mesh has a UV map. The maple has flames that run outward from the seam in the middle of the back, and the varnish is a little worn where hand and chin touch it.

What is simple or left out:
- When you turn a peg, its string does not wind up or change its bend.
- The pegs go into the solid sides of the pegbox. There are no drilled holes behind them if you pull one out.
- The frog does not slide when you turn the screw.
- The hair is one flat ribbon and stays straight. On a real bow it gives way a little at the string.
- The wear is painted into the textures, so very close up it looks soft.

License: Creative Commons Attribution (CC-BY). Use it for anything, paid work included. Please give credit as "Pardon_My_Manas on BlendSwap".

Includes .blend (saved with Blender 5.3), FBX, GLB and OBJ. The FBX and GLB keep every part, its pivot, the swinging strings and the whole loop. Set the scene to 30 fps before you import them. The loop then runs from frame 1 to 480 with the GLB and from 2 to 481 with the FBX, so set the end frame yourself. On whole frames both match the .blend. If you play them at more than 30 fps, parts of the bow can sit up to 0.8 mm off between two frames. The steps under "What you can do" are for the .blend. In the other two the bow does not start at 0, and after you import the GLB you have to change a part's rotation mode from Quaternion to XYZ Euler before you can type an angle. The OBJ is one still model without movement, with the bow on the G string. The backdrop in the pictures is not in the file.

There is a grand piano in the same store. Pardon_My_Manas also sells larger, more detailed models on BlendSwap.

## What's included

- `free-violin.blend`: Blender 5.3 file with textures packed, set up for the Asset Browser
- `exports/free-violin.fbx`: FBX with embedded textures
- `exports/free-violin.glb`: glTF binary with embedded textures
- `exports/obj/free-violin.obj`: OBJ with MTL and textures

## Specs

| | |
|---|---|
| Made in | Blender 5.3 |
| Size (W × D × H) | 73.1 cm × 22.8 cm × 63.3 cm |
| Scale | Real-world, 1 unit = 1 meter |
| Polygons | 25,550 faces, 48,860 triangles |
| Objects | 22 |
| Materials | Varnished Maple, Bare Wood, Varnished Spruce, Ebony, Bridge Maple, Tail Cord, Silver, Cork, String Silk, Wound String, Polished Steel, Pernambuco, Bone Plate, Grip Leather, Silver Winding, Pearl, Bow Hair, Stand Beech, Felt |
| Textures | bare-wood.jpg (1024×1024), beech.jpg (1024×1024), bow-hair-normal.jpg (512×512), bow-hair.jpg (512×512), bridge-maple.jpg (1024×1024), cork.jpg (512×512), ebony-rough.jpg (1024×1024), ebony.jpg (1024×1024), felt.jpg (512×512), leather-normal.jpg (512×512), leather.jpg (512×512), maple-normal.jpg (2048×2048), maple-rough.jpg (2048×2048), maple.jpg (4096×4096), pearl.jpg (512×512), pernambuco.jpg (1024×1024), spruce-normal.jpg (1280×2048), spruce-rough.jpg (1280×2048), spruce.jpg (2560×4096), winding-normal.jpg (512×512), winding.jpg (512×512) |

## Using it in Blender

Open the .blend, or add its folder as an asset library: Edit > Preferences > File Paths > Asset Libraries > Add. Then drag **Violin** in from the Asset Browser.

## Other apps

The exports have modifiers applied. Shader effects beyond a standard Principled BSDF don't carry over to FBX, GLB or OBJ, so use the .blend for the exact look.

## License

Creative Commons Attribution (CC-BY)

## AI disclosure

Modeled with Blender Python scripts written with an AI assistant (Claude), directed and reviewed by the creator. The textures are drawn by code written the same way. No AI image or mesh generators were used.

Made by Pardon_My_Manas.
