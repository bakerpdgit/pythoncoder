import turtle
pen = turtle.Turtle()
pen.pensize(15)
colours = ["red", "orange", "yellow", "green"]
for index in range(4):
    radius = 150 - index * 20
    pen.pencolor(colours[index])
# start
    pen.penup()
    pen.setposition(radius, 0)
    pen.pendown()
    pen.setposition(0, radius) #distractor
# end
    pen.setheading(90)
# start
    pen.circle(radius, 180)
    pen.circle(radius) #distractor
# end
turtle.done()
