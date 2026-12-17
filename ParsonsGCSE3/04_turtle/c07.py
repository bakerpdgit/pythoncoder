import turtle
screen = turtle.Screen()
screen.setup(400, 400)
pen = turtle.Turtle()
pen.penup()
pen.setposition(-100, 0)
pen.pendown()
# start
for point in range(5):
    pen.forward(200)
    pen.right(144)
    pen.right(72) #distractor
    pen.forward(144) #distractor
# end
turtle.done()
