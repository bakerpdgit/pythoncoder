import turtle
pen = turtle.Turtle()
def square(x):
    pen.penup()
    pen.setposition(x, 0)
    pen.pendown()
    for side in range(4):
        pen.forward(50)
        pen.left(90)
square(-150)
square(-25)
square(100)
turtle.done()

