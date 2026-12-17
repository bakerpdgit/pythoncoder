import turtle
pen = turtle.Turtle()
# start
sides = int(input("How many sides? "))
angle = 360 / sides
for side in range(sides):
    pen.forward(60)
    pen.left(angle)
angle = 180 / sides #distractor
# end
turtle.done()
