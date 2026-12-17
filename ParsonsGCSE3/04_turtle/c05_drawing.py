import turtle
pen = turtle.Turtle()
pen.fillcolor("yellow")
pen.begin_fill()
pen.circle(50)
pen.end_fill()
pen.penup()
pen.setposition(100, 0)
pen.pendown()
pen.fillcolor("orange")
pen.begin_fill()
for side in range(4):
    pen.forward(80)
    pen.left(90)
pen.end_fill()
turtle.done()

