import bpy
import math
import random

# -----------------------------
# Clear existing objects
# -----------------------------
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

# -----------------------------
# Create palm
# -----------------------------
bpy.ops.mesh.primitive_cube_add(
    location=(0, 0, 0)
)

palm = bpy.context.object
palm.name = "Palm"
palm.scale = (1.8, 2.2, 0.45)

# -----------------------------
# Finger creation
# -----------------------------
def create_finger(name, x, y, length=1.8):

    bpy.ops.mesh.primitive_cube_add(
        location=(x, y, 0.25)
    )

    finger = bpy.context.object
    finger.name = name

    finger.scale = (0.3, length, 0.3)

    return finger


# Four fingers
index = create_finger("Index", -1.2, 3.0)
middle = create_finger("Middle", -0.4, 3.2)
ring = create_finger("Ring", 0.4, 3.0)
little = create_finger("Little", 1.2, 2.7)

# Thumb
thumb = create_finger("Thumb", -2.0, 0.8, 1.3)

# -----------------------------
# Sensor simulation
# -----------------------------

def simulate_flex():
    """
    Simulates flex sensor values.
    Real sensor values will later
    come from ESP32.
    """

    return random.randint(0, 100)


def simulate_pressure():

    return random.randint(0, 100)


def simulate_tremor():

    return random.uniform(-5, 5)


# -----------------------------
# Update hand
# -----------------------------

def update_hand():

    flex = simulate_flex()
    pressure = simulate_pressure()
    tremor = simulate_tremor()

    # Convert flex value to angle
    angle = math.radians(
        flex * 0.7
    )

    # Finger bending
    index.rotation_euler[0] = angle
    middle.rotation_euler[0] = angle
    ring.rotation_euler[0] = angle
    little.rotation_euler[0] = angle

    # Thumb
    thumb.rotation_euler[0] = angle

    # Tremor effect
    palm.rotation_euler[2] = math.radians(tremor)

    # Print readings
    print(
        "Flex:",
        flex,
        "Pressure:",
        pressure,
        "Tremor:",
        round(tremor, 2)
    )

    # Run again after 100 ms
    bpy.app.timers.register(
        update_hand,
        first_interval=0.1
    )


# Start animation
update_hand()