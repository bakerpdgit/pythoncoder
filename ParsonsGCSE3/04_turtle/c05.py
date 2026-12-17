import turtle
pen = turtle.Turtle()
pen.fillcolor("yellow")
# start
pen.begin_fill()
pen.circle(50)
pen.end_fill()
# end
pen.penup()
pen.setposition(100, 0)
pen.pendown()
pen.fillcolor("orange")
# start
pen.begin_fill()
for side in range(4):
    pen.forward(80)
    pen.left(90)
pen.end_fill()
# end
turtle.done()
