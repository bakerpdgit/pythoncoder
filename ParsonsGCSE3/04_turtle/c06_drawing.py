import turtle
pen = turtle.Turtle()
pen.pensize(15)
colours = ["red", "orange", "yellow", "green"]
for index in range(4):
    radius = 150 - index * 20
    pen.pencolor(colours[index])
    pen.penup()
    pen.setposition(radius, 0)
    pen.pendown()
    pen.setheading(90)
    pen.circle(radius, 180)
turtle.done()

