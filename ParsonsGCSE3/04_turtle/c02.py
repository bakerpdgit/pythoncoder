import turtle
pen = turtle.Turtle()
# start
pen.pencolor("blue")
for side in range(4):
    pen.forward(100)
    pen.left(90)
pen.pencolor("red")
for side in range(3):
    pen.forward(150)
    pen.left(120)
    pen.left(60) #distractor
# end
turtle.done()
