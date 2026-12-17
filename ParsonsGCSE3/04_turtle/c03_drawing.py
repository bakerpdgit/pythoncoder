import turtle
pen = turtle.Turtle()
sides = int(input("How many sides? "))
angle = 360 / sides
for side in range(sides):
    pen.forward(60)
    pen.left(angle)
turtle.done()

