import turtle
pen = turtle.Turtle()
# start
def square(x):
    pen.penup()
    pen.setposition(x, 0)
    pen.pendown()
    for side in range(4):
        pen.forward(50)
        pen.left(90)
    pen.setposition(0, x) #distractor
# end
square(-150)
square(-25)
square(100)
turtle.done()
